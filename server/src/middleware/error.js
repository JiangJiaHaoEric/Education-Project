export function notFound(req, res) {
  res.status(404).json({ code: 404, message: '接口不存在', data: null });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  console.error(err);
  res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
}
