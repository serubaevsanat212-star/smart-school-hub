# Smart School Hub — Render + Neon starter

Бұл нұсқа SQLite емес, Neon PostgreSQL қолданады. Render-дің тегін веб-қызметі ұйқы режиміне өткенде де деректер сыртқы Neon дерекқорында сақталады.

## Қажетті аккаунттар
- GitHub: осы жобаның файлдарын репозиторийге жүктеу үшін
- Neon: PostgreSQL дерекқоры
- Render: сайтты жариялау

## Neon
1. Neon-да жаңа project жасаңыз.
2. Dashboard ішінен pooled connection string көшіріңіз.
3. Connection string құпия болып саналады; оны ешкімге жібермеңіз.

## Render
1. GitHub репозиторийін Render-ге қосыңыз.
2. Web Service таңдаңыз.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Environment Variables ішіне:
   - `DATABASE_URL` = Neon connection string
   - `SESSION_SECRET` = ұзын кездейсоқ құпия мән
6. Free plan таңдаңыз және Deploy жасаңыз.

## Алғашқы кіру
Логин: `admin`
Құпиясөз: `Admin2026!`

Бірінші кірген соң құпиясөзді ауыстырыңыз. Нақты мектеп деректерін енгізбес бұрын қауіпсіздік аудиті, резервтік көшіру және рұқсаттарды тексеру қажет.

## Маңызды шектеулер
Render Free қызметі 15 минут әрекет болмаса ұйықтайды; қайта ашылуы біраз уақыт алуы мүмкін. Neon Free жоспарының ресурстық лимиттері бар. Бұл — демонстрациялық/сынақ нұсқа, production мектеп жүйесі емес.
