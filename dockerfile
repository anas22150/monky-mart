FROM node:18-alpine

WORKDIR /app

# نسخ ملفات الاعتماديات أولاً
COPY package*.json ./

RUN npm install --production

# نسخ باقي الملفات
COPY . .

# تعريض المنفذ
EXPOSE 3000

# متغير البيئة للمنفذ
ENV PORT=3000

# تشغيل الخادم
CMD ["node", "server.js"]