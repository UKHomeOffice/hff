import { test as base } from 'playwright-bdd';
import { basePage } from '../pages/base-page';
import { hffFeedbackSentPage } from '../pages/hff-feedback-sent-page';
import { hffYourFeedbackPage } from '../pages/hff-your-feedback-page';

type Pages = {
  basePage: basePage;
  hffFeedbackSentPage: hffFeedbackSentPage;
  hffYourFeedbackPage: hffYourFeedbackPage;
};

export const test = base.extend<{ pages: Pages }>({
  pages: async ({ page }, use) => {
    await use({
      basePage: new basePage(page),
      hffFeedbackSentPage: new hffFeedbackSentPage(page),
      hffYourFeedbackPage: new hffYourFeedbackPage(page),
    });
  },
});

export const expect = test.expect;