function splitIntoSentences(text) {
  return text
    .split(/[.!?]+/g)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function splitIntoWords(text) {
  return text
    .toLowerCase()
    .match(/[a-z0-9']+/g) || [];
}

function average(numbers) {
  if (!numbers.length) {
    return 0;
  }

  return numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
}

function topEntries(map, limit = 5) {
  return [...map.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));
}

function countMatches(text, pattern) {
  const matches = text.match(pattern);
  return matches ? matches.length : 0;
}

export function buildStyleProfile(text) {
  const sentences = splitIntoSentences(text);
  const words = splitIntoWords(text);
  const wordFrequency = new Map();

  for (const word of words) {
    if (word.length < 4) {
      continue;
    }

    wordFrequency.set(word, (wordFrequency.get(word) || 0) + 1);
  }

  const averageSentenceLength = average(
    sentences.map((sentence) => splitIntoWords(sentence).length),
  );
  const lowercaseText = text.toLowerCase();
  const rhetoricalQuestionRate = countMatches(text, /\?/g) / Math.max(sentences.length, 1);
  const exclamationRate = countMatches(text, /!/g) / Math.max(sentences.length, 1);
  const contractionRate =
    countMatches(lowercaseText, /\b\w+'(t|re|ve|ll|d|s|m)\b/g) / Math.max(words.length, 1);
  const firstPersonRate =
    countMatches(lowercaseText, /\b(i|me|my|mine|we|our|ours|us)\b/g) /
    Math.max(words.length, 1);

  return {
    sampleLength: words.length,
    averageSentenceLength,
    rhetoricalQuestionRate,
    exclamationRate,
    contractionRate,
    firstPersonRate,
    favoriteWords: topEntries(wordFrequency, 6),
  };
}

function describeSentenceStyle(profile) {
  if (profile.averageSentenceLength >= 22) {
    return "prefers longer, more layered sentences";
  }

  if (profile.averageSentenceLength >= 14) {
    return "balances medium-length sentences with clarity";
  }

  return "leans toward short, direct sentences";
}

function describeVoice(profile) {
  const traits = [];

  if (profile.firstPersonRate > 0.04) {
    traits.push("personal");
  }

  if (profile.contractionRate > 0.025) {
    traits.push("conversational");
  }

  if (profile.rhetoricalQuestionRate > 0.08) {
    traits.push("question-driven");
  }

  if (profile.exclamationRate > 0.08) {
    traits.push("high-energy");
  }

  if (!traits.length) {
    return "measured and neutral";
  }

  return traits.join(", ");
}

export function summarizeProfile(profile) {
  const favoriteWords = profile.favoriteWords.map((item) => item.word).join(", ") || "none yet";

  return [
    {
      title: "Sentence rhythm",
      body: `${describeSentenceStyle(profile)} with an average of ${profile.averageSentenceLength.toFixed(1)} words per sentence.`,
    },
    {
      title: "Voice signature",
      body: `The writing reads as ${describeVoice(profile)} based on pronoun, punctuation, and contraction usage.`,
    },
    {
      title: "Repeat vocabulary",
      body: `Common anchor words in the sample: ${favoriteWords}.`,
    },
  ];
}

export function generateSuggestions(profile, draft) {
  const suggestions = [];
  const draftWords = splitIntoWords(draft);
  const averageDraftSentenceLength = average(
    splitIntoSentences(draft).map((sentence) => splitIntoWords(sentence).length),
  );

  if (!draft.trim()) {
    return [
      {
        title: "Add a draft",
        reason: "Suggestions appear after the user provides new writing to compare against the style profile.",
      },
    ];
  }

  if (profile.averageSentenceLength > averageDraftSentenceLength + 4) {
    suggestions.push({
      title: "Expand sentence flow",
      reason: "The user's past writing tends to use longer sentences. Consider combining short statements with transitions to sound more natural to their voice.",
    });
  }

  if (profile.averageSentenceLength < averageDraftSentenceLength - 4) {
    suggestions.push({
      title: "Tighten the draft",
      reason: "The sample voice is more concise. Breaking long sentences into smaller beats would better match the user's usual rhythm.",
    });
  }

  if (profile.contractionRate > 0.025 && !/\b\w+'(t|re|ve|ll|d|s|m)\b/i.test(draft)) {
    suggestions.push({
      title: "Use a more conversational cadence",
      reason: "The user's writing often includes contractions. Replacing a few formal phrases with natural contractions may make the draft feel more authentic.",
    });
  }

  if (profile.firstPersonRate > 0.04 && !/\b(i|we|my|our)\b/i.test(draft)) {
    suggestions.push({
      title: "Bring the writer into the sentence",
      reason: "The source material frequently uses first-person language. Adding direct ownership can make the draft feel more like the user wrote it.",
    });
  }

  const favoriteWordMatches = profile.favoriteWords.filter(({ word }) =>
    draftWords.includes(word),
  );

  if (!favoriteWordMatches.length && profile.favoriteWords.length) {
    suggestions.push({
      title: "Reintroduce signature vocabulary",
      reason: `The user often returns to words like ${profile.favoriteWords
        .slice(0, 3)
        .map(({ word }) => `"${word}"`)
        .join(", ")}. If appropriate, bringing back familiar vocabulary can reinforce voice consistency.`,
    });
  }

  if (!suggestions.length) {
    suggestions.push({
      title: "Strong style match",
      reason: "This draft already tracks closely with the tone signals found in the user's earlier writing.",
    });
  }

  return suggestions;
}
