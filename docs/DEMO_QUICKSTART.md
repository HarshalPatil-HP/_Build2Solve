# SahiScan | Ma'am ke saamne 5-minute demo

**Pehle se ready rakho** — stable internet, ek approved inspector, ek saved scan aur downloaded PDF. Admin login demo se pehle khud check karo. Password screen par mat dikhana.

## 1. Start karo

Repo root se do PowerShell terminals kholo. Branch `git branch --show-current` mein `task/adaptive-ocr` honi chahiye.

| Terminal | Commands |
|---|---|
| Backend | `cd Backend` phir `npm start` |
| Frontend | `cd Frontend` phir `npm run dev` |

[Health](http://localhost:5000/api/health) check karo. Frontend terminal mein Vite ka **Local** URL kholo. Port 3000 busy ho toh Vite automatically 3001 ya agla free port lega. Neeche ke links mein bhi wahi port use karo. Roles ke liye separate Chrome profiles use karo.

## 2. Accounts pehle set karo

- **Admin** — [Sign in](http://localhost:3000/auth) par pehle banaya hua admin account use karo. Setup mein diya email `admin@mail.com` tha. Apna saved password use karo. Admin signup public nahi hai.
- **Inspector** — Create Account → Inspector. Name `Demo Inspector`, email `inspection.demo18@example.com`, apna unique 8+ character password aur confirmation. Agar email used hai toh existing login use karo.
- **Approval** — Admin se [Inspector accounts](http://localhost:3000/admin/inspectors) par apni demo application approve karo. Phir inspector sign in kare.
- **Consumer** — Guest se start karo. Complaint ke time User select karke `Demo Consumer`, `consumer.demo18@example.com` aur alag password se register karo, ya existing user login karo.

## 3. Demo isi order mein dikhao

1. **Guest** → Scan without signing in. Root ka `Gemini_Generated_Image_e9sd44e9sd44e9sd.png`, product `Kurkure`, category Food, imported No. Photo mein 94g ko Result se compare karo. Green ka matlab text read hua, legal approval nahi.
2. **Complaint** → File complaint → same browser mein login → Save and continue. Shop `Demo Store`, address `College Road, Nashik, Maharashtra`, issue Other, description `Classroom demonstration only. Please check the printed price on the pack.` GPS optional hai. Submit karke reference dikhao.
3. **Inspector** → [Inspections](http://localhost:3000/inspections) → New inspection. Premises `Demo Store`, same address → Start inspection → Scan a product here. Gits ke liye `Gemini_Generated_Image_w1ipkww1ipkww1ip.png`, Food, imported No. Product list aur PDF dikhao. Saare products add karne ke baad hi close karo.
4. **Admin** → [Complaint register](http://localhost:3000/admin/complaints) → sirf demo reference par PDF/DOCX → Start review → Mark resolved. Consumer ke [My complaints](http://localhost:3000/complaints) ko refresh karo.

**Internet slow?** Repeat clicks mat karo. [History](http://localhost:3000/history) se saved scan dikhao. Internet bilkul band ho toh pehle download kiya hua PDF kholo. Clearly bolo ki yeh previous run hai.

**Viva line** — “Tesseract text padhta hai. Missing fields ke liye hum label ki lines enlarge karke dobara padhte hain. Gemini photo ko context ke saath padhta hai. Agar readings disagree karein toh hum manual review dikhate hain.”
