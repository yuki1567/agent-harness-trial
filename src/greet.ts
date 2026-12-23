const MAX_NAME_LENGTH = 20;

export function greet(name?: string, greeting?: string, upper = false): string {
  const trimmedName = name?.trim() || "World";
  if ([...trimmedName].length > MAX_NAME_LENGTH) {
    throw new Error(`名前は${MAX_NAME_LENGTH}文字以内で指定してください`);
  }
  const trimmedGreeting = greeting?.trim() || "Hello";
  return `${trimmedGreeting}, ${upper ? trimmedName.toUpperCase() : trimmedName}!`;
}
