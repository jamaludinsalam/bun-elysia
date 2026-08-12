function getClientInfo(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')
  const realIp = request.headers.get('x-real-ip')
  
  return {
    clientIp: forwarded?.split(',')[0]?.trim() || realIp || 'unknown',
    userAgent: request.headers.get('user-agent') || 'unknown'
  }
}

export default getClientInfo