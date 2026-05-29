import { LightningElement, wire } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import getLeadsByRegion from '@salesforce/apex/LeadRoutingBoardController.getLeadsByRegion';

const REFRESH_INTERVAL_MS = 30000;

const HEADER_CLASS_BY_COLOR = {
    blue: 'column-header header-blue',
    green: 'column-header header-green',
    orange: 'column-header header-orange',
    purple: 'column-header header-purple'
};

export default class LeadRoutingBoard extends LightningElement {
    columns = [];
    isLoading = true;
    errorMessage;
    refreshIntervalId;
    wiredLeadsResult;

    @wire(getLeadsByRegion)
    wiredLeads(result) {
        this.wiredLeadsResult = result;
        const { data, error } = result;

        if (data) {
            this.columns = data.map((column) => ({
                ...column,
                headerClass: HEADER_CLASS_BY_COLOR[column.color] || 'column-header',
                hasLeads: column.leads && column.leads.length > 0
            }));
            this.errorMessage = undefined;
            this.isLoading = false;
        } else if (error) {
            this.errorMessage = this.reduceError(error);
            this.isLoading = false;
        }
    }

    connectedCallback() {
        this.refreshIntervalId = window.setInterval(() => {
            this.refreshBoard();
        }, REFRESH_INTERVAL_MS);
    }

    disconnectedCallback() {
        if (this.refreshIntervalId) {
            window.clearInterval(this.refreshIntervalId);
        }
    }

    async refreshBoard() {
        if (this.wiredLeadsResult) {
            try {
                await refreshApex(this.wiredLeadsResult);
            } catch (error) {
                this.errorMessage = this.reduceError(error);
            }
        }
    }

    reduceError(error) {
        if (Array.isArray(error?.body)) {
            return error.body.map((item) => item.message).join(', ');
        }
        return error?.body?.message || error?.message || 'Unable to load lead routing data.';
    }
}
