import { createBdd } from 'playwright-bdd';
import { test } from '../fixture/fixtures';

const { When, Then } = createBdd(test);


Then('the {string} page should have no accessibility violations', async ({ pages }, arg: string) => {
  await pages.basePage.assertAccessibility();
});

When('I continue from the {string} page', async ({ pages }, page: string) => {
  await pages.hffYourFeedbackPage.selectCheckboxOrRadioOptionWithText('Very satisfied');
  await pages.hffYourFeedbackPage.clickSendFeedBack();
});
