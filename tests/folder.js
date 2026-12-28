// Settings is folders since v0.67. Opens one if it is shut, the way a person does.
module.exports = async function folder(page, key) {
  const box = page.locator('#set-' + key);
  if (await box.getAttribute('open') === null) await box.locator('> summary').click();
};
