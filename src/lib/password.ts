export function passwordChangeError(current: string, next: string, confirmation: string): string | null {
  if (!current) return "Informe sua senha atual.";
  if (next.length < 8) return "A nova senha precisa ter ao menos 8 caracteres.";
  if (next !== confirmation) return "A confirmação não corresponde à nova senha.";
  if (next === current) return "A nova senha deve ser diferente da atual.";
  return null;
}

/** Reset by e-mail link: there is no current password to compare with. */
export function newPasswordError(next: string, confirmation: string): string | null {
  if (next.length < 8) return "A nova senha precisa ter ao menos 8 caracteres.";
  if (next !== confirmation) return "A confirmação não corresponde à nova senha.";
  return null;
}
