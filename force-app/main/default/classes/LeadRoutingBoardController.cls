public with sharing class LeadRoutingBoardController {
    private static final Map<String, String> REGION_BY_QUEUE = new Map<String, String>{
        'East_US_Team' => 'eastUs',
        'West_US_Team' => 'westUs',
        'Europe_Team' => 'europe',
        'Global_Team' => 'global'
    };

    private static final List<String> QUEUE_DEVELOPER_NAMES = new List<String>{
        'East_US_Team',
        'West_US_Team',
        'Europe_Team',
        'Global_Team'
    };

    @AuraEnabled(cacheable=true)
    public static List<RegionColumn> getLeadsByRegion() {
        Map<String, Id> queueIdsByDeveloperName = new Map<String, Id>();
        for (Group queueRecord : [
            SELECT Id, DeveloperName
            FROM Group
            WHERE Type = 'Queue' AND DeveloperName IN :QUEUE_DEVELOPER_NAMES
        ]) {
            queueIdsByDeveloperName.put(queueRecord.DeveloperName, queueRecord.Id);
        }

        Map<Id, String> regionKeyByQueueId = new Map<Id, String>();
        for (String developerName : QUEUE_DEVELOPER_NAMES) {
            Id queueId = queueIdsByDeveloperName.get(developerName);
            if (queueId != null) {
                regionKeyByQueueId.put(queueId, REGION_BY_QUEUE.get(developerName));
            }
        }

        Map<String, List<LeadCard>> leadsByRegion = new Map<String, List<LeadCard>>();
        for (String regionKey : REGION_BY_QUEUE.values()) {
            leadsByRegion.put(regionKey, new List<LeadCard>());
        }

        if (!regionKeyByQueueId.isEmpty()) {
            for (Lead leadRecord : [
                SELECT Id, Name, Company, Country, Status, CreatedDate, OwnerId
                FROM Lead
                WHERE OwnerId IN :regionKeyByQueueId.keySet()
                ORDER BY CreatedDate DESC
            ]) {
                String regionKey = regionKeyByQueueId.get(leadRecord.OwnerId);
                if (regionKey != null) {
                    leadsByRegion.get(regionKey).add(new LeadCard(leadRecord));
                }
            }
        }

        return new List<RegionColumn>{
            buildColumn('East US', 'eastUs', 'blue', leadsByRegion.get('eastUs')),
            buildColumn('West US', 'westUs', 'green', leadsByRegion.get('westUs')),
            buildColumn('Europe', 'europe', 'orange', leadsByRegion.get('europe')),
            buildColumn('Global', 'global', 'purple', leadsByRegion.get('global'))
        };
    }

    private static RegionColumn buildColumn(
        String label,
        String key,
        String color,
        List<LeadCard> leads
    ) {
        RegionColumn column = new RegionColumn();
        column.label = label;
        column.key = key;
        column.color = color;
        column.leads = leads != null ? leads : new List<LeadCard>();
        column.count = column.leads.size();
        return column;
    }

    public class RegionColumn {
        @AuraEnabled
        public String label { get; set; }
        @AuraEnabled
        public String key { get; set; }
        @AuraEnabled
        public String color { get; set; }
        @AuraEnabled
        public Integer count { get; set; }
        @AuraEnabled
        public List<LeadCard> leads { get; set; }
    }

    public class LeadCard {
        @AuraEnabled
        public Id id { get; set; }
        @AuraEnabled
        public String name { get; set; }
        @AuraEnabled
        public String company { get; set; }
        @AuraEnabled
        public String country { get; set; }
        @AuraEnabled
        public String status { get; set; }
        @AuraEnabled
        public Datetime createdDate { get; set; }

        public LeadCard(Lead leadRecord) {
            id = leadRecord.Id;
            name = leadRecord.Name;
            company = leadRecord.Company;
            country = leadRecord.Country;
            status = leadRecord.Status;
            createdDate = leadRecord.CreatedDate;
        }
    }
}
