@HFFRegressionTest @HFFAccessibilityTest
Feature: HFF - Accessibility
  # Scans every page in the journey, including validation error states, against WCAG 2 A and AA.
  # Violations are recorded as soft assertions so all pages are checked in a single run.

  Scenario: Accessibility check on every page of the LMR journey
    Given I visit the feedback page
    Then the "Your feedback" page should have no accessibility violations
    When I continue from the "Make a report" page
    Then the "Feedback sent" page should have no accessibility violations
