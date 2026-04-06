export function ageCategoryFromAge(age: number): "U15" | "U17" | "U19" | "SENIOR" {
  if (age < 15) return "U15";
  if (age < 17) return "U17";
  if (age < 19) return "U19";
  return "SENIOR";
}
