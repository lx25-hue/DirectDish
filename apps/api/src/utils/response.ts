export const sendSuccess = <T>(res: import('express').Response, data: T, statusCode = 200) => {
  return res.status(statusCode).json({
    status: 'success',
    data,
  });
};

export const sendError = (
  res: import('express').Response,
  message: string,
  statusCode = 400,
  details?: unknown
) => {
  return res.status(statusCode).json({
    status: 'error',
    message,
    ...(details ? { details } : {}),
  });
};
