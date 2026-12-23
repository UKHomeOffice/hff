import { createBdd } from 'playwright-bdd';
import { test } from '../fixture/fixtures';

const { When, Then } = createBdd(test);


Then('the {string} page should have no accessibility violations', async ({ pages }, arg: string) => {
  await pages.basePage.assertAccessibility();
});

When('I complete the {string} page with valid answers and continue', async ({ pages }, arg: string) => {
  await pages.hffYourFeedbackPage.selectCheckboxOrRadioOptionWithText('Very satisfied');
  await pages.hffYourFeedbackPage.clickSendFeedBack();
});
