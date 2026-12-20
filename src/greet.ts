export function greet(name?: string, greeting?: string): string {
  const trimmedName = name?.trim();
  const trimmedGreeting = greeting?.trim();
  return `${trimmedGreeting ? trimmedGreeting : "Hello"}, ${trimmedName ? trimmedName : "World"}!`;
}
