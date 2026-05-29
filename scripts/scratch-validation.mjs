import { chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const TARGET_ORG = 'vf-scratch';
const SCREENSHOTS_DIR = path.join(PROJECT_ROOT, 'screenshots');
const WORKSPACE_PATH = '/lightning/n/Lead_Routing_Workspace';

let stepIndex = 0;
let failedStep = null;

function logStep(name, detail) {
  console.log(`\n=== Step: ${name} ===`);
  console.log(`Checking: ${detail}`);
}

function parseSfJson(output) {
  const jsonStart = output.indexOf('{');
  if (jsonStart === -1) {
    throw new Error(`No JSON in sf output: ${output.slice(0, 200)}`);
  }
  return JSON.parse(output.slice(jsonStart));
}

function sfQuery(soql) {
  const cmd = `sf data query --query ${JSON.stringify(soql)} --target-org ${TARGET_ORG} --json`;
  return parseSfJson(execSync(cmd, { cwd: PROJECT_ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }));
}

function getFrontdoorUrl() {
  const cmd = `sf org open --target-org ${TARGET_ORG} --url-only --json`;
  return parseSfJson(execSync(cmd, { cwd: PROJECT_ROOT, encoding: 'utf8' })).result.url;
}

function getLexBase() {
  const instanceUrl = parseSfJson(
    execSync(`sf org display --target-org ${TARGET_ORG} --json`, {
      cwd: PROJECT_ROOT,
      encoding: 'utf8'
    })
  ).result.instanceUrl;
  if (instanceUrl.includes('.lightning.force.com')) {
    return instanceUrl.replace(/\/$/, '');
  }
  if (instanceUrl.includes('.my.salesforce.com')) {
    return instanceUrl.replace('.my.salesforce.com', '.lightning.force.com').replace(/\/$/, '');
  }
  return instanceUrl.replace(/\/$/, '');
}

async function screenshot(page, label) {
  stepIndex += 1;
  const fileName = `${String(stepIndex).padStart(2, '0')}-${label}.png`;
  const filePath = path.join(SCREENSHOTS_DIR, fileName);
  await page.screenshot({ path: filePath, fullPage: true });
  console.log(`Screenshot saved: screenshots/${fileName}`);
}

async function navigate(page, url, retries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(3000);
      return;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await page.waitForTimeout(2000);
      }
    }
  }
  throw lastError;
}

function assertQueueCounts() {
  const result = sfQuery(
    'SELECT Owner.Name queueName, COUNT(Id) cnt FROM Lead GROUP BY Owner.Name ORDER BY Owner.Name'
  );
  const records = result.result?.records ?? [];
  const counts = Object.fromEntries(records.map((row) => [row.queueName, row.cnt]));

  const expectedQueues = ['East US Team', 'West US Team', 'Europe Team', 'Global Team'];
  for (const queueName of expectedQueues) {
    if (!counts[queueName] || Number(counts[queueName]) < 3) {
      throw new Error(
        `Expected at least 3 leads in "${queueName}", found ${counts[queueName] ?? 0}. Counts: ${JSON.stringify(counts)}`
      );
    }
  }

  const total = records.reduce((sum, row) => sum + Number(row.cnt), 0);
  if (total < 12) {
    throw new Error(`Expected at least 12 routed leads total, found ${total}`);
  }

  return counts;
}

function createRoutedLead() {
  const apex = `
Lead testLead = new Lead(
  LastName = 'Playwright',
  FirstName = 'Validation',
  Company = 'QA Routing Inc',
  Country = 'United States',
  State = 'NY',
  Status = 'Open - Not Contacted'
);
Database.DMLOptions opts = new Database.DMLOptions();
opts.assignmentRuleHeader.useDefaultRule = true;
Database.insert(testLead, opts);
System.debug('PLAYWRIGHT_LEAD_ID=' + testLead.Id);
`;
  const apexPath = path.join(PROJECT_ROOT, 'scripts', '.playwright-create-lead.apex');
  fs.writeFileSync(apexPath, apex.trim());
  const output = execSync(
    `sf apex run --file ${JSON.stringify(apexPath)} --target-org ${TARGET_ORG}`,
    {
      cwd: PROJECT_ROOT,
      encoding: 'utf8'
    }
  );
  const match = output.match(/PLAYWRIGHT_LEAD_ID=([a-zA-Z0-9]{15,18})/);
  if (!match) {
    throw new Error('Could not parse created lead Id from apex output');
  }
  return match[1];
}

function assertLeadInQueue(leadId, queueLabel) {
  const result = sfQuery(
    `SELECT Id, Owner.Name FROM Lead WHERE Id = '${leadId}' LIMIT 1`
  );
  const lead = result.result?.records?.[0];
  if (!lead) {
    throw new Error(`Lead ${leadId} not found`);
  }
  if (lead.Owner?.Name !== queueLabel) {
    throw new Error(`Lead ${leadId} owner is "${lead.Owner?.Name}", expected "${queueLabel}"`);
  }
}

async function run() {
  if (fs.existsSync(SCREENSHOTS_DIR)) {
    for (const file of fs.readdirSync(SCREENSHOTS_DIR)) {
      if (file.endsWith('.png')) {
        fs.unlinkSync(path.join(SCREENSHOTS_DIR, file));
      }
    }
  }
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  stepIndex = 0;
  const frontdoorUrl = getFrontdoorUrl();
  const lexBase = getLexBase();
  const workspaceUrl = `${lexBase}${WORKSPACE_PATH}`;

  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const page = await browser.newPage();

  try {
    logStep('Login', 'Authenticate to scratch org via frontdoor URL');
    await navigate(page, frontdoorUrl);
    await screenshot(page, 'login');

    logStep('Open Lightning home', 'Establish Lightning session after frontdoor login');
    await navigate(page, `${lexBase}/lightning/page/home`);
    await screenshot(page, 'lightning-home');

    logStep('Open workspace', 'Load Lead Routing Workspace Lightning app page');
    await navigate(page, workspaceUrl);
    await screenshot(page, 'workspace-loaded');

    logStep('Verify seed distribution', '12+ leads with 3+ per regional queue via SOQL');
    const seedCounts = assertQueueCounts();
    console.log('Queue counts:', seedCounts);
    await screenshot(page, 'seed-data-verified');

    logStep('Create NY lead', 'Insert United States / NY lead with assignment rules enabled');
    const newLeadId = createRoutedLead();
    console.log(`Created lead: ${newLeadId}`);
    await screenshot(page, 'lead-created');

    logStep('Verify East routing', 'New lead Owner should be East US Team');
    assertLeadInQueue(newLeadId, 'East US Team');
    console.log(`Lead ${newLeadId} routed to East US Team`);

    logStep('Reload workspace', 'Re-open board after routing change');
    await navigate(page, workspaceUrl);
    await screenshot(page, 'workspace-after-routing');

    logStep('Verify post-create counts', 'East US Team count increased after new lead');
    const postCounts = assertQueueCounts();
    if (Number(postCounts['East US Team']) < 4) {
      throw new Error(
        `East US Team should have at least 4 leads after test insert, found ${postCounts['East US Team']}`
      );
    }
    await screenshot(page, 'final-state');

    console.log('\nAll Playwright validation steps passed.');
    await browser.close();
    process.exit(0);
  } catch (error) {
    failedStep = error.message;
    console.error(`\nFAILED: ${error.message}`);
    try {
      await screenshot(page, 'failure');
    } catch {
      // ignore screenshot errors during failure
    }
    await browser.close();
    process.exit(1);
  }
}

console.log('Starting Playwright. Steps to be tested:');
console.log('1. Login — frontdoor authentication to vf-scratch');
console.log('2. Open Lightning home — establish LEX session');
console.log('3. Open workspace — Lead Routing Workspace app page loads');
console.log('4. Verify seed distribution — 12+ leads, 3+ per queue (SOQL)');
console.log('5. Create NY lead — insert lead with assignment rules (Apex)');
console.log('6. Verify East routing — new lead owned by East US Team (SOQL)');
console.log('7. Reload workspace — board reloads after routing');
console.log('8. Verify post-create counts — East US Team has 4+ leads (SOQL)');

run();
