import { Locator, Page } from '@playwright/test';
import { basePage } from './base-page';

export class hffYourFeedbackPage extends basePage {
    readonly improvementsTextField: Locator;
    readonly sendFeedbackButton: Locator;
    readonly acceptCookieButton: Locator;
    readonly hideThisMessageButton: Locator;

    constructor(page: Page) {
        super(page);
        this.improvementsTextField = page.locator('#improvements');
        this.sendFeedbackButton = page.getByRole('button', { name: 'Send feedback', exact: true });
        this.acceptCookieButton = page.locator('#accept-cookies-button');
        this.hideThisMessageButton = page.locator('#hide-accept-cookie-banner');
    }

    async expectedPageTitle(): Promise<string> {
        return "Your feedback – Home Office Forms – GOV.UK";
    }

    async openFbfHomePage() {
        await this.page.goto('/');
        if (await this.acceptCookieButton.isVisible()) {
            await this.click(this.acceptCookieButton);
        }

        if (await this.hideThisMessageButton.isVisible()) {
            await this.click(this.hideThisMessageButton);
        }

        await this.assertPageTitle(await this.expectedPageTitle());
    }

    async enterText(text: string) {
        await this.type(this.improvementsTextField, text);
    }

    async clickSendFeedBack() {
        await this.click(this.sendFeedbackButton);
    }
}
