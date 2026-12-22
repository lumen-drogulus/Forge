// FORGE: whose copy this is.
// This is the ONLY app file that differs between copies of FORGE.
// When updating a copy from the main app, copy every file EXCEPT this one
// (and each copy's own guide.html and README.md).
// Both addresses are blank: since v0.34 main keeps its data on the phone too,
// with the "Back up data" button as its off-phone copy. The Google Sheet code
// still works if an address is ever put back here.

const FORGE_CONFIG = {
  owner: "Jonny",
  sheetsWebhookUrl: "",
  sheetsViewUrl: "",
  // Web testing only (v0.61.4): where the recap's Email feedback button writes to.
  // This is the off switch: blank it (or leave the line out, as other copies do)
  // and the reminder, the button and its What's new note are gone.
  feedbackEmail: "jonny@forgestrengthapp.com"
};
