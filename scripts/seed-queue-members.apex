Set<String> queueDeveloperNames = new Set<String>{
    'East_US_Team',
    'West_US_Team',
    'Europe_Team',
    'Global_Team'
};
List<GroupMember> queueMembers = new List<GroupMember>();
for (Group queueGroup : [
    SELECT Id
    FROM Group
    WHERE Type = 'Queue' AND DeveloperName IN :queueDeveloperNames
]) {
    queueMembers.add(new GroupMember(GroupId = queueGroup.Id, UserOrGroupId = UserInfo.getUserId()));
}
if (!queueMembers.isEmpty()) {
    insert queueMembers;
}
System.debug('Added current user to ' + queueMembers.size() + ' routing queues.');
