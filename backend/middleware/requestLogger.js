export default function requestLogger(request, response, next) {
  const startedAt = process.hrtime.bigint();

  response.on('finish', () => {
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    console.log(
      `[${request.method}] [${request.originalUrl}] [${response.statusCode}] [${elapsedMs.toFixed(2)}ms]`,
    );
  });

  next();
}
