import {
  buildStyleProfile,
  summarizeProfile,
  generateSuggestions,
} from "./style-profile.js";
import { initGoogleSources } from "./google-sources.js";

const sourceText = document.querySelector("#sourceText");
const draftText = document.querySelector("#draftText");
const buildProfileBtn = document.querySelector("#buildProfileBtn");
const loadDemoBtn = document.querySelector("#loadDemoBtn");
const profileCards = document.querySelector("#profileCards");
const suggestionsList = document.querySelector("#suggestionsList");

const demoSource = `I like writing in a way that feels warm, specific, and a little reflective. I usually explain why something matters instead of just stating the outcome. If a sentence starts feeling too stiff, I'll soften it with a contraction or a more human transition. I also tend to use first-person framing when I want the message to feel accountable and clear.

When I send notes to people, I want them to feel momentum. I don't want to sound robotic. I want the writing to feel like a real person is thinking through the idea, shaping it, and inviting someone else into it. That means the pacing matters, the emotional temperature matters, and the exact words matter more than people think.`;

const demoDraft = `The proposal is complete. The next step is to present it to the team. The message should explain the scope and expected impact.`;

function renderCards(cards) {
  profileCards.innerHTML = cards
    .map(
      (card) => `
        <article class="profile-card">
          <h3>${card.title}</h3>
          <p>${card.body}</p>
        </article>
      `,
    )
    .join("");
}

function renderSuggestions(items) {
  suggestionsList.innerHTML = items
    .map(
      (item) => `
        <article class="suggestion-card">
          <h3>${item.title}</h3>
          <p><strong>Why:</strong> ${item.reason}</p>
        </article>
      `,
    )
    .join("");
}

function rebuildProfile() {
  const source = sourceText.value.trim();
  const draft = draftText.value.trim();

  if (!source) {
    renderCards([
      {
        title: "No source text yet",
        body: "Paste writing samples from the user first so Ghostwriter has a voice profile to learn from.",
      },
    ]);
    renderSuggestions([
      {
        title: "Waiting for samples",
        reason: "The suggestion engine needs examples of the user's writing before it can align a new draft to that voice.",
      },
    ]);
    return;
  }

  const profile = buildStyleProfile(source);
  const cards = summarizeProfile(profile);
  const suggestions = generateSuggestions(profile, draft);

  renderCards(cards);
  renderSuggestions(suggestions);
}

buildProfileBtn.addEventListener("click", rebuildProfile);
loadDemoBtn.addEventListener("click", () => {
  sourceText.value = demoSource;
  draftText.value = demoDraft;
  rebuildProfile();
});

renderCards([
  {
    title: "Ready for samples",
    body: "This MVP uses local heuristics to estimate sentence rhythm, tone markers, and recurring vocabulary from pasted writing.",
  },
  {
    title: "Extension-friendly",
    body: "The same style engine can be reused inside a browser extension so profile creation and suggestion logic stay consistent.",
  },
]);

renderSuggestions([
  {
    title: "Next draft suggestions appear here",
    reason: "Build a profile from real writing samples, then compare a new draft against it to see style-aware guidance.",
  },
]);

initGoogleSources({
  getCurrentSamples: () => sourceText.value,
  onImportSamples: (nextValue) => {
    sourceText.value = nextValue;
    rebuildProfile();
  },
});
