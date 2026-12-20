export function greet(
  name?: string,
  greeting?: string,
  punctuation?: string,
): string {
  const trimmedName = name?.trim();
  const trimmedGreeting = greeting?.trim();
  const trimmedPunctuation = punctuation?.trim();
  return `${trimmedGreeting ? trimmedGreeting : "Hello"}, ${trimmedName ? trimmedName : "World"}${trimmedPunctuation ? trimmedPunctuation : "!"}`;
}
