export const PASSWORD_PATTERN =
	/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/

export const PASSWORD_MESSAGE =
	'password deve ter no mínimo 12 caracteres e incluir letra maiúscula, minúscula, número e caractere especial'
