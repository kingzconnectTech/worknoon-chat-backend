/**
 * Utility to format successful API responses consistently.
 */
const sendSuccess = (res, data = null, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({
    status: 'success',
    message,
    data
  });
};

/**
 * Utility to format error API responses consistently.
 */
const sendError = (res, message = 'An error occurred', statusCode = 500, errors = null) => {
  return res.status(statusCode).json({
    status: `${statusCode}`.startsWith('4') ? 'fail' : 'error',
    message,
    ...(errors && { errors })
  });
};

module.exports = {
  sendSuccess,
  sendError
};
