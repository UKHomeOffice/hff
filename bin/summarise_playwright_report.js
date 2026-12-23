'use strict';

const fs = require('node:fs');

const CATEGORIES = [
  { key: 'expected', label: 'Passed' },
  { key: 'unexpected', label: 'Failed' },
  { key: 'flaky', label: 'Flaky' },
  { key: 'skipped', label: 'Skipped' }
];

const PASS_GIF_URL =
  'https://slack-imgs.com/?c=1&o1=ro&url=https%3A%2F%2Fmedia.giphy.com%2Fmedia%2FxT5LMMETA7GN69gE7u%2Fgiphy.gif';
const FAIL_GIF_URL =
  'https://slack-imgs.com/?c=1&o1=ro&url=https%3A%2F%2Fmedia.giphy.com%2Fmedia%2FgXF3P4m5CMPTy%2Fgiphy.gif';
const INVALID_RESULTS =
  'Results: INVALID (Playwright status or summary is missing, invalid, or belongs to another build)';
function parseExitCode(value) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 255) {
    return value;
  }
  if (typeof value === 'string' && /^(0|[1-9]\d{0,2})$/.test(value) && Number(value) <= 255) {
    return Number(value);
  }
  return null;
}

function collectOutcomes(suites, outcomes = []) {
  if (!Array.isArray(suites)) {
    throw new Error('test suites are missing or invalid');
  }
  for (const suite of suites) {
    if (!suite || typeof suite !== 'object' ||
        (suite.specs !== undefined && !Array.isArray(suite.specs))) {
      throw new Error('test suites are invalid');
    }
    for (const spec of suite.specs || []) {
      if (!spec || !Array.isArray(spec.tests)) {
        throw new Error('test entries are missing or invalid');
      }
      for (const test of spec.tests) {
        if (!test || !CATEGORIES.some(category => category.key === test.status)) {
          throw new Error('test outcomes are missing or invalid');
        }
        outcomes.push(test.status);
      }
    }
    collectOutcomes(suite.suites === undefined ? [] : suite.suites, outcomes);
  }
  return outcomes;
}

function buildSummary(report, rawExitCode, buildNumber, readError) {
  const playwrightExitCode = parseExitCode(rawExitCode);
  const issues = [];
  if (playwrightExitCode === null) {
    issues.push('Playwright exit status is missing or invalid');
  }
  if (!buildNumber) {
    issues.push('Drone build number is missing');
  }
  if (readError) {
    issues.push(readError);
  }

  let counts = null;
  let percentages = null;
  let reported = null;
  let discovered = null;

  try {
    if (!report || typeof report !== 'object' || Array.isArray(report) ||
        !report.stats || typeof report.stats !== 'object' || !Array.isArray(report.errors)) {
      throw new Error('Playwright statistics or run errors are missing or invalid');
    }

    const outcomes = collectOutcomes(report.suites);
    discovered = outcomes.length;
    counts = {};
    for (const { key } of CATEGORIES) {
      const count = report.stats[key];
      if (!Number.isSafeInteger(count) || count < 0) {
        throw new Error(`stats.${key} must be a non-negative integer`);
      }
      counts[key] = count;
    }
    reported = CATEGORIES.reduce((sum, { key }) => sum + counts[key], 0);
    if (!Number.isSafeInteger(reported)) {
      throw new Error('result count exceeds the supported integer range');
    }
    if (discovered === 0) {
      throw new Error('no test outcomes were reported');
    }
    if (CATEGORIES.some(({ key }) =>
      counts[key] !== outcomes.filter(status => status === key).length)) {
      throw new Error('Playwright statistics do not match test outcomes');
    }
    if (playwrightExitCode === 0 && counts.unexpected > 0) {
      throw new Error('Playwright exited successfully despite unexpected test outcomes');
    }
    if (report.errors.length) {
      throw new Error(`${report.errors.length} Playwright run error(s); see build logs`);
    }
    percentages = Object.fromEntries(CATEGORIES.map(({ key }) =>
      [key, Number((counts[key] / discovered * 100).toFixed(1))]));
  } catch (error) {
    issues.push(error.message);
    counts = null;
    percentages = null;
    reported = null;
    discovered = null;
  }

  const valid = issues.length === 0;
  return {
    valid,
    testStatus: valid && playwrightExitCode === 0 ? 'Passed' : 'Failed',
    buildNumber: buildNumber || null,
    playwrightExitCode,
    counts,
    percentages,
    reported,
    discovered,
    issues
  };
}

function summaryText(summary) {
  if (!summary.counts || !summary.percentages ||
      summary.reported === null || summary.discovered === null) {
    return [
      'Passed: N/A No Of Tests: N/A',
      'Failed: N/A No Of Tests: N/A',
      'Flaky: N/A No Of Tests: N/A',
      'Skipped: N/A No Of Tests: N/A',
      'Total Results Reported: unknown',
      `Results: INVALID (${summary.issues.join('; ') || 'Playwright results are invalid'})`
    ].join('\n');
  }

  const lines = CATEGORIES.map(({ key, label }) =>
    `${label}: ${summary.percentages[key].toFixed(1)}% No Of Tests: ${summary.counts[key]}`);
  lines.push(`Total Results Reported: ${summary.reported} of ${summary.discovered}`);
  if (!summary.valid) {
    lines.push(`Results: INVALID (${summary.issues.join('; ')})`);
  }
  return lines.join('\n');
}

function readTextFile(path) {
  try {
    return fs.readFileSync(path, 'utf8').trim();
  } catch (error) {
    if (error.code === 'ENOENT') {
      return '';
    }
    throw error;
  }
}

function parseSavedStatus(contents, buildNumber) {
  const match = contents.match(/^(\d+):(0|[1-9]\d{0,2}|unavailable)$/);
  if (!match || match[1] !== buildNumber || match[2] === 'unavailable') {
    return null;
  }
  const exitCode = Number(match[2]);
  return exitCode <= 255 ? exitCode : null;
}

function hasValidMetrics(summary) {
  if (!summary || summary.valid !== true ||
      !summary.counts || !summary.percentages ||
      !Number.isSafeInteger(summary.reported) || summary.reported < 0 ||
      !Number.isSafeInteger(summary.discovered) || summary.discovered <= 0) {
    return false;
  }
  const countsValid = CATEGORIES.every(({ key }) =>
    Number.isSafeInteger(summary.counts[key]) && summary.counts[key] >= 0 &&
    typeof summary.percentages[key] === 'number' && Number.isFinite(summary.percentages[key]));
  return countsValid &&
    CATEGORIES.reduce((sum, { key }) => sum + summary.counts[key], 0) === summary.reported &&
    summary.reported === summary.discovered &&
    CATEGORIES.every(({ key }) =>
      summary.percentages[key] === Number((summary.counts[key] / summary.discovered * 100).toFixed(1)));
}

function formatSlackResults(text, valid) {
  let results = text;
  let resultsValid = valid;
  if (!results) {
    results = [
      'Passed: N/A No Of Tests: N/A',
      'Failed: N/A No Of Tests: N/A',
      'Flaky: N/A No Of Tests: N/A',
      'Skipped: N/A No Of Tests: N/A',
      'Total Results Reported: unknown'
    ].join('\n');
    resultsValid = false;
  }
  if (!resultsValid && !results.includes('Results: INVALID')) {
    results = `${results}\n${INVALID_RESULTS}`;
  }
  return results;
}

function normalizeEnvironment(environment) {
  const value = typeof environment === 'string' ? environment.trim() : '';
  if (!value) {
    return 'unavailable';
  }
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function buildPayload({
  buildNumber,
  buildStatus,
  branch,
  environment,
  buildLink,
  reportUrl,
  savedStatus,
  summary,
  summaryText: resultsText
}) {
  const exitCode = parseSavedStatus(savedStatus || '', String(buildNumber || ''));
  const metricsValid = hasValidMetrics(summary);
  const summaryMatchesRun = metricsValid &&
    typeof resultsText === 'string' &&
    resultsText === summaryText(summary) &&
    summary.buildNumber === String(buildNumber) &&
    summary.playwrightExitCode === exitCode &&
    (exitCode === 0 ? summary.testStatus === 'Passed' : summary.testStatus === 'Failed');
  const formattedResults = formatSlackResults(
    resultsText,
    summaryMatchesRun && !resultsText?.includes('Results: INVALID')
  );
  const testStatus = summaryMatchesRun && exitCode === 0 &&
    !formattedResults.includes('Results: INVALID') ? 'Passed' : 'Failed';
  const preview = [
    '****************** Start of HFF Test Report ******************',
    'Nightly Playwright Tests',
    `Status: ${testStatus}`
  ].join('\n');
  const safeBuildLink = typeof buildLink === 'string' && /^https?:\/\//i.test(buildLink);
  const buildReference = safeBuildLink
    ? `<${buildLink}|#${buildNumber || 'unknown'}>`
    : `#${buildNumber || 'unknown'}`;
  const safeReportUrl = typeof reportUrl === 'string' && /^https?:\/\//i.test(reportUrl);
  const reportLink = safeReportUrl
    ? `<${reportUrl}|View Test Report> (downloads the single-file HTML report)`
    : `Allure report unavailable; see ${safeBuildLink ? `<${buildLink}|build logs>` : 'build logs'}`;
  const report = [
    'Service Name: HFF',
    'Service Abbreviation: HFF',
    `Status: ${buildStatus || 'unknown'}`,
    `Branch: ${branch || 'unknown'}`,
    `Environment: ${normalizeEnvironment(environment)}`,
    `Build: ${buildReference}`,
    `Test Status: ${testStatus}`,
    '',
    'Test Results:',
    formattedResults,
    reportLink,
    '****************** End of HFF Test Report ******************'
  ].join('\n');

  return {
    text: preview,
    mrkdwn: false,
    attachments: [{
      color: testStatus === 'Passed' ? 'good' : 'danger',
      fallback: preview,
      text: report,
      mrkdwn_in: ['text'],
      image_url: testStatus === 'Passed' ? PASS_GIF_URL : FAIL_GIF_URL
    }]
  };
}

function createSlackPayload() {
  const [statusPath, textOutputPath, jsonOutputPath, reportUrlPath] = process.argv.slice(3);
  if (!statusPath || !textOutputPath || !jsonOutputPath || !reportUrlPath) {
    process.stderr.write(
      'Usage: node bin/summarise_playwright_report.js --slack-payload <status> ' +
      '<summary-txt> <summary-json> <report-url>\n'
    );
    process.exitCode = 1;
    return;
  }

  let summary;
  try {
    summary = JSON.parse(readTextFile(jsonOutputPath));
  } catch {
    summary = null;
  }

  const payload = buildPayload({
    buildNumber: process.env.DRONE_BUILD_NUMBER,
    buildStatus: process.env.DRONE_BUILD_STATUS,
    branch: process.env.DRONE_BRANCH,
    environment: process.env.NIGHTLY_E2E_BASE_URL,
    buildLink: process.env.DRONE_BUILD_LINK,
    reportUrl: readTextFile(reportUrlPath),
    savedStatus: readTextFile(statusPath),
    summary,
    summaryText: readTextFile(textOutputPath)
  });
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--slack-payload') {
    createSlackPayload();
    return;
  }
  const [inputPath, textOutputPath, rawExitCode, jsonOutputPath, buildNumber] = args;
  if (!inputPath || !textOutputPath || !jsonOutputPath || !buildNumber) {
    process.stderr.write(
      'Usage: node bin/summarise_playwright_report.js <playwright-json> <summary-txt> ' +
      '<playwright-exit-code> <summary-json> <build-number>\n'
    );
    process.exitCode = 1;
    return;
  }

  let report;
  let readError;
  try {
    report = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  } catch (error) {
    readError = `unable to read Playwright results: ${error.message}`;
  }

  const summary = buildSummary(report, rawExitCode, buildNumber, readError);
  const text = summaryText(summary);
  fs.writeFileSync(textOutputPath, `${text}\n`, 'utf8');
  fs.writeFileSync(jsonOutputPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  process.stdout.write(`${text}\n`);
  if (!summary.valid) {
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}

module.exports = { buildSummary, summaryText, buildPayload };
