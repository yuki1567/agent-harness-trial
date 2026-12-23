export type ParsedArgs = {
  name: string | undefined;
  greeting: string | undefined;
  upper: boolean;
  lower: boolean;
  repeat: number;
};

export function parseArgs(args: string[]): ParsedArgs {
  const positional: string[] = [];
  let upper = false;
  let lower = false;
  let repeat = 1;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--upper") {
      upper = true;
    } else if (arg === "--lower") {
      lower = true;
    } else if (arg === "--repeat") {
      i++;
      const value = args[i];
      if (value === undefined) {
        throw new Error("--repeat の後に回数を指定してください");
      }
      if (!/^(?:[1-9]|10)$/.test(value)) {
        throw new Error("--repeat には1から10までの整数を指定してください");
      }
      repeat = Number(value);
    } else if (arg !== undefined) {
      positional.push(arg);
    }
  }
  if (upper && lower) {
    throw new Error("--upper と --lower は一緒に指定できません");
  }
  return {
    name: positional[0],
    greeting: positional[1],
    upper,
    lower,
    repeat,
  };
}
