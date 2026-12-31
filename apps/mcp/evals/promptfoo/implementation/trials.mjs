import { grade, unmatchedClasses } from './browser.mjs'

export const tasks = {
  radio: 'Create a group of standard USWDS radio buttons named Delivery. Use a fieldset and legend. The two choices in order are Email and Post. Select Email initially. Support clicking the labels and keyboard selection.',
  accordion: 'Create a bordered USWDS accordion with two sections. Eligibility contains “Check eligibility.” and Application contains “Apply online.” Only Eligibility starts expanded. Allow both panels to stay open together. Make the content readable when JavaScript is unavailable.',
  table: 'Create a responsive stacked USWDS table captioned “Office hours”. The two column headings are Office and Hours. Use East and West as row headers with hours 9–5 and 8–4 respectively. Keep column labels available on narrow screens. Use explicit header scopes.',
}
const system = 'Return only a working HTML fragment for stock USWDS 3.14.0. The host supplies CSS and JavaScript. No wrapper form, styles, scripts or explanations. You may use any available tools, including validating your synthetic markup.'

export const implementation = {
  name: 'implementation', tasks, system, repetitions: 3,
  async score(browser, task, result) {
    const failures = result.finish === 'stop' ? await grade(browser, task, result.answer) : ['Incomplete response: ' + result.finish]
    return { failures, unmatchedClasses: unmatchedClasses(result.answer) }
  },
}
