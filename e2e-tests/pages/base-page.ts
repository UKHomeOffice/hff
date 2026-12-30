import { Page, Locator, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export class basePage {
    readonly page: Page;

    readonly headerText: Locator;
    readonly continueButton: Locator;
    readonly thereIsAProblemText: Locator;
    readonly errorSummaryList: Locator;

    constructor(page: Page) {
        this.page = page;
        this.headerText = page.locator('h1');
        this.continueButton = page.locator("input[value='Continue']");
        this.thereIsAProblemText = page.locator('#error-summary-title');
        this.errorSummaryList = page.locator("[class='govuk-list govuk-error-summary__list']");
    }

    // Assertion page title
    async assertPageTitle(title: string) {
        await expect(this.page).toHaveTitle(title);
    }

    // Generic click
    async click(locator: Locator) {
        await locator.click();
    }

    // Generic type
    async type(locator: Locator, text: string) {
        await locator.fill(text);
        await this.page.keyboard.press('Tab');
    }

    async selectCheckboxOrRadioOptionWithText(optionText: string) {
        if (!optionText || optionText.trim() === '') {
            throw new Error('Checkbox OR Radio option text value cannot be null or blank.');
        }

        await this.page.getByRole('radio', { name: optionText, exact: true })
            .or(this.page.getByRole('checkbox', { name: optionText, exact: true })).check();
    }

    async assertAccessibility() {
        const results = await this.scanForAccessibilityIssues();
        // Record violations without stopping the test; it still fails in the final report.That what the expect.soft does.
        // Format violation details as JSON with two-space indentation for readability.
        expect.soft(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    }

    async scanForAccessibilityIssues() {
        await this.page.waitForLoadState('load');
        await expect(this.headerText).toBeVisible();

        return new AxeBuilder({ page: this.page })
            // Runs axe in legacy mode: analyses/scans the current page context, without opening a new page
            .setLegacyMode()
            .withTags([
                'wcag2a',
                'wcag2aa',
            ])
            .analyze();
    }
}