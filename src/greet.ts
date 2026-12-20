export function greet(name?: string, greeting?: string, upper = false): string {
  const trimmedName = name?.trim() || "World";
  const trimmedGreeting = greeting?.trim() || "Hello";
  return `${trimmedGreeting}, ${upper ? trimmedName.toUpperCase() : trimmedName}!`;
}
