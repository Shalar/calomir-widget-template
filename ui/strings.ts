/**
 * The widget's text in each language it speaks. Calomir sends the viewer's language as `locale`
 * (e.g. "en", "de"); pick the closest one you have and fall back to English.
 */
export interface Strings {
  readonly hello: (name: string) => string;
}

const EN: Strings = {
  hello: (name) => `Hello from ${name}!`,
};

const DE: Strings = {
  hello: (name) => `Hallo von ${name}!`,
};

export function strings(locale: string): Strings {
  return locale.toLowerCase().startsWith("de") ? DE : EN;
}
