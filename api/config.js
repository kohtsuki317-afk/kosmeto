// 画面側にSupabaseの接続先を渡す（公開してよい値だけ）
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    url: process.env.SUPABASE_URL || '',
    anon: process.env.SUPABASE_ANON_KEY || '',
    ai: !!process.env.ANTHROPIC_API_KEY,
  });
}
