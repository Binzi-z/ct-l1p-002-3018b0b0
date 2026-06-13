export default (req, res) => {
  const sessionId = req.headers['sessionid'] || ''
  res.end(JSON.stringify({ sessionId }))
}
