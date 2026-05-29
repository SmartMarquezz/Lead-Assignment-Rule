List<Lead> sampleLeads = new List<Lead>{
    new Lead(
        LastName = 'Martinez',
        FirstName = 'Sofia',
        Company = 'Harbor Finance Group',
        Country = 'United States',
        State = 'New York',
        Status = 'Open - Not Contacted'
    ),
    new Lead(
        LastName = 'Chen',
        FirstName = 'Daniel',
        Company = 'Atlantic Cloud Partners',
        Country = 'United States',
        State = 'New Jersey',
        Status = 'Working - Contacted'
    ),
    new Lead(
        LastName = 'Brooks',
        FirstName = 'Alicia',
        Company = 'Sunrise Retail Labs',
        Country = 'United States',
        State = 'Florida',
        Status = 'Open - Not Contacted'
    ),
    new Lead(
        LastName = 'Nguyen',
        FirstName = 'Kevin',
        Company = 'Pacific Data Systems',
        Country = 'United States',
        State = 'California',
        Status = 'Open - Not Contacted'
    ),
    new Lead(
        LastName = 'Patel',
        FirstName = 'Priya',
        Company = 'Cascade Analytics',
        Country = 'United States',
        State = 'Oregon',
        Status = 'Working - Contacted'
    ),
    new Lead(
        LastName = 'Foster',
        FirstName = 'Megan',
        Company = 'Summit Health Tech',
        Country = 'United States',
        State = 'Washington',
        Status = 'Open - Not Contacted'
    ),
    new Lead(
        LastName = 'Garcia',
        FirstName = 'Lucia',
        Company = 'Iberia Logistics SA',
        Country = 'Spain',
        Status = 'Open - Not Contacted'
    ),
    new Lead(
        LastName = 'Ruiz',
        FirstName = 'Carlos',
        Company = 'Madrid Energy Co',
        Country = 'Spain',
        Status = 'Working - Contacted'
    ),
    new Lead(
        LastName = 'Lopez',
        FirstName = 'Elena',
        Company = 'Barcelona Ventures',
        Country = 'Spain',
        Status = 'Open - Not Contacted'
    ),
    new Lead(
        LastName = 'Okafor',
        FirstName = 'Amara',
        Company = 'Lagos Trade Network',
        Country = 'Nigeria',
        Status = 'Open - Not Contacted'
    ),
    new Lead(
        LastName = 'Tanaka',
        FirstName = 'Hiro',
        Company = 'Tokyo Robotics Inc',
        Country = 'Japan',
        Status = 'Working - Contacted'
    ),
    new Lead(
        LastName = 'Singh',
        FirstName = 'Ravi',
        Company = 'Mumbai FinServe',
        Country = 'India',
        Status = 'Open - Not Contacted'
    )
};

Database.DMLOptions routingOptions = new Database.DMLOptions();
routingOptions.assignmentRuleHeader.useDefaultRule = true;
Database.insert(sampleLeads, routingOptions);

System.debug('Seeded ' + sampleLeads.size() + ' sample leads with assignment rules.');
