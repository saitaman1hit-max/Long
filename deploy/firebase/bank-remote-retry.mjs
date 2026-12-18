// Retry transient service failures only. Quota/auth failures stop immediately.
export async function requestClassification(request, { attempts = 3, delay = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  for (let index = 0; index < attempts; index++) {
    try {
      const response = await request();
      if (response.status === 200) return response.body;
      throw Object.assign(Error(response.body?.error || 'TokenRouter chưa phân loại được.'), { status: response.status });
    } catch (error) {
      if (index + 1 >= attempts || ![502, 503, 504].includes(error.status)) throw error;
      await delay((index + 1) * 5000);
    }
  }
}
