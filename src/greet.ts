export function greet(name?: string, greeting?: string, upper = false): string {
  const trimmedName = name?.trim().replace(/ {2,}/g, " ") || "World";
  const trimmedGreeting = greeting?.trim() || "Hello";
  return `${trimmedGreeting}, ${upper ? trimmedName.toUpperCase() : trimmedName}!`;
}
