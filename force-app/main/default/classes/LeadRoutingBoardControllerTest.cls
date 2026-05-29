@IsTest
private class LeadRoutingBoardControllerTest {
    @IsTest
    static void getLeadsByRegionReturnsFourColumns() {
        Map<String, Id> queueIds = new Map<String, Id>();
        for (Group queueRecord : [
            SELECT Id, DeveloperName
            FROM Group
            WHERE Type = 'Queue' AND DeveloperName IN ('East_US_Team', 'Global_Team')
        ]) {
            queueIds.put(queueRecord.DeveloperName, queueRecord.Id);
        }

        System.assert(queueIds.containsKey('East_US_Team'), 'East queue should exist');
        System.assert(queueIds.containsKey('Global_Team'), 'Global queue should exist');

        Lead eastLead = new Lead(
            LastName = 'Test East',
            Company = 'East Co',
            Country = 'United States',
            State = 'New York',
            Status = 'Open - Not Contacted'
        );
        Lead globalLead = new Lead(
            LastName = 'Test Global',
            Company = 'Global Co',
            Country = 'Canada',
            Status = 'Open - Not Contacted'
        );

        Database.DMLOptions options = new Database.DMLOptions();
        options.assignmentRuleHeader.useDefaultRule = true;
        Database.insert(new List<Lead>{ eastLead, globalLead }, options);

        Test.startTest();
        List<LeadRoutingBoardController.RegionColumn> columns = LeadRoutingBoardController.getLeadsByRegion();
        Test.stopTest();

        System.assertEquals(4, columns.size(), 'Should return four region columns');

        Map<String, LeadRoutingBoardController.RegionColumn> columnsByKey = new Map<String, LeadRoutingBoardController.RegionColumn>();
        for (LeadRoutingBoardController.RegionColumn column : columns) {
            columnsByKey.put(column.key, column);
        }

        System.assert(columnsByKey.get('eastUs').count >= 1, 'East column should include routed lead');
        System.assert(columnsByKey.get('global').count >= 1, 'Global column should include routed lead');
    }
}
