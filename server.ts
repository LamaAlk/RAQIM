import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/time', (_req, res) => {
    res.json({ epochMs: Date.now() });
  });

  app.get('/api/standalone-html', (_req, res) => {
    const distHtml = path.resolve(process.cwd(), 'dist', 'index.html');
    if (fs.existsSync(distHtml)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
      res.sendFile(distHtml);
      return;
    }
    res.status(404).json({ error: 'Standalone HTML build not found yet.' });
  });

  app.get('/api/offline-zip', (_req, res) => {
    const zipPath = path.resolve(process.cwd(), 'dist', 'lama-planner-offline.zip');
    if (fs.existsSync(zipPath)) {
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="lama-planner-offline.zip"');
      res.sendFile(zipPath);
      return;
    }
    res.status(404).json({ error: 'Offline ZIP package not found yet.' });
  });

  app.post('/api/extract-verses', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'مفتاح Gemini API غير مفعّل في إعدادات الخادم لقراءة الصور تلقائياً. يمكنك لصق النص أو اختيار السورة مباشرة.',
      });
      return;
    }

    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || !mimeType) {
        res.status(400).json({ error: 'الصورة غير صالحة أو مفقودة.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: 'اقرأ هذه الصورة بدقة واستخرج كل السور والآيات القرآنية المذكورة فيها. حدد اسم السورة ورقمها (1-114)، ونطاق الآيات إن وُجد (fromAyah إلى toAyah، أو 1 إلى آخر آية إن كانت سورة كاملة)، وعدد التكرار المطلوب (repeatCount، الافتراضي 1)، وحدد هل العنصر مناسب كمقتطف قرآني للآيات المحددة (isExcerpt: true للآيات المحددة مثل [البقرة: 102] و false للسور الكاملة في قائمة الأوراد).',
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                surahName: { type: Type.STRING },
                surahNumber: { type: Type.INTEGER },
                fromAyah: { type: Type.INTEGER },
                toAyah: { type: Type.INTEGER },
                repeatCount: { type: Type.INTEGER },
                isExcerpt: { type: Type.BOOLEAN },
              },
              required: ['title', 'surahName', 'surahNumber', 'fromAyah', 'toAyah', 'repeatCount', 'isExcerpt'],
            },
          },
        },
      });

      const jsonText = (response.text ?? '[]').trim();
      const items = JSON.parse(jsonText);
      res.json({ items: Array.isArray(items) ? items : [] });
    } catch (err: unknown) {
      console.error('Error extracting verses from image:', err);
      const message = err instanceof Error ? err.message : 'تعذر تحليل الصورة حالياً.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
