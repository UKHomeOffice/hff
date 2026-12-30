import { Locator, Page } from '@playwright/test';
import { basePage } from './base-page';

export class hffFeedbackSentPage extends basePage {

    readonly HeaderText: Locator;

    constructor(page: Page) {
        super(page);
        this.HeaderText = page.locator('h1');
    }

    async expectedPageTitle(): Promise<string> {
        return "Feedback sent - Home Office Forms – GOV.UK";
    }

    getLinkByText(linkText: string): Locator {
        return this.page.getByRole('link', { name: linkText, exact: true });
    }
}
