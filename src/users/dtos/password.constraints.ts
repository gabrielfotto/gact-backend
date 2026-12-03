export const PASSWORD_PATTERN =
	/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/

export const PASSWORD_MESSAGE =
	'password must be at least 12 characters and include uppercase, lowercase, a number, and a special character'
