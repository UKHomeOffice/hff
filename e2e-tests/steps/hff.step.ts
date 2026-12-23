import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test } from '../fixture/fixtures';

export const { Given, When, Then } = createBdd(test);

Given('I visit the feedback page', async ({ pages }) => {
  await pages.hffYourFeedbackPage.openFbfHomePage();
});

When('I choose to select {string} on the feedback page', async ({ pages }, option: string) => {
  if (!option?.trim()) {
    return;
  }

  await pages.hffYourFeedbackPage.selectCheckboxOrRadioOptionWithText(option);
});

When('I enter {string} in the How could we improve this form field', async ({ pages }, text: string) => {
  await pages.hffYourFeedbackPage.enterText(text || '');
});

When('I choose to send feedback', async ({ pages }) => {
  await pages.hffYourFeedbackPage.clickSendFeedBack();
});

Then('I am navigated to {string} page', async ({ pages }, expectedPageHeaderText: string) => {
  await pages.hffFeedbackSentPage.assertPageTitle(await pages.hffFeedbackSentPage.expectedPageTitle());

  const actualPageHeaderTextLocator = pages.hffFeedbackSentPage.headerText;
  await expect(actualPageHeaderTextLocator).toHaveText(expectedPageHeaderText);
});

Then('{string} link is displayed', async ({ pages }, linkText: string) => {
  await expect(pages.hffFeedbackSentPage.getLinkByText(linkText)).toBeVisible();
});
