# SahiScan — pehli project discussion

**Opening (Harshal, 10 seconds)**  
“Ma’am, SahiScan mein user packaged product ke label ki photo deta hai. Hum usme se net quantity aur MRP jaise declarations padhne ki koshish karte hain. Aaj ek saved result se dikhate hain ki photo se finding kaise banti hai aur kahaan insaan ko verify karna padta hai.”

## 1. Frontend teammate

“Ma’am, humne paanch screens ka flow tay kiya hai — Login, Scan, Result, History aur Admin. Jo UI aap dekh rahi hain woh AI ki madad se bana React prototype hai. Isse hum upload se result tak ka flow try kar paaye. Timeline ke hisaab se mujhe ab tak React par hona tha. Abhi main JavaScript mein form submit karna aur API ka response screen par dikhana practice kar raha hoon. Harshal React mein guide kar sakta hai. Final implementation ke liye React continue karein ya plain HTML, CSS aur JavaScript use karein, ye decision abhi khula hai.”

**Agar ma’am poochhein “Scan click karne par kya hota hai?”**  
“Browser selected photo aur product details ko ek form request mein backend ko bhejta hai. Jab tak jawab aata hai, user ko loading dikhti hai. Phir response ke hisaab se result ya error message dikhta hai.”

## 2. Harshal — backend

“Ma’am, meri responsibility Node.js aur Express wala backend hai. Implementation aur debugging mein maine AI ki help li. Mere kaam ka ek example testing hai. Maine packet ki photo se result compare kiya. Label par 100g tha, lekin screen par 0g ko pass dikhaya gaya tha. Isi case se humne decide kiya ki zero ya unclear quantity par review chahiye. Main aapko isi example se backend ka flow dikha sakta hoon.”

**“Itne folders kyun?”**  
“Ek request follow karte hain. `POST /api/scans` ki route request ko controller tak laati hai. Controller scan service ko kaam deta hai. OCR photo ko text mein padhta hai. Extraction ka kaam hai decide karna ki kaunsa number packet ki net quantity hai — recipe mein likha 20g bhi mil sakta hai. Rule engine us extracted value par check lagata hai. Scan service result save karti hai aur frontend ko jawab milta hai. Agar galat number chuna gaya, main pehle OCR text aur extraction dekhunga.”

Code kholne ka order: `Backend/src/routes/scan.route.js` → `Backend/src/services/scan.service.js` → `Backend/src/services/extraction.service.js`. Rule ka follow-up aaye toh `Backend/src/services/ruleEngine.service.js` kholo.

## 3. Database teammate

**Pehle ye example samjho.** Ek user aaj aur kal ek hi packet ki photo leta hai. User ek hi hai, par scans do alag events hain. MongoDB mein har scan ek **document** hai. Mongoose ka **schema** code mein batata hai ki document mein kaunse fields hain, unka type kya hai aur kaunse required hain. **ObjectId** doosre document ko reference karne ke kaam aata hai.

**Bolne ki script**  
“Ma’am, meri responsibility database side ki hai. Scan ka schema ek example hai. Har scan mein `scannedBy` se User aur `productId` se Product ka reference milta hai. Dono required hain. `imageUrls` photo ke links rakhta hai, `ocrRawText` machine ne jo padha woh rakhta hai, aur `analysis` checks ka result rakhta hai. Isliye History se purana scan kholte waqt us photo par dobara OCR chalane ki zaroorat nahi padti.”

**“History ke liye schema mein kya decision liya?”**  
“`scan.model.js` mein `{ scannedBy: 1, createdAt: -1 }` index hai. Jaise mujhe ek user ke latest scans chahiye, toh database user ke hisaab se records dhoondh kar newest-first order mein padh sakta hai.” Ye index `Backend/src/models/scan.model.js` mein dikhao.

**Rehearsal:** Har teammate ek line apne words mein jode — “Maine khud ___ kiya tha; yeh uska example hai.” “Maine schema design kiya” ya “Maine routes likhe” tabhi bolo jab wahi tumhara actual contribution tha. Schema review kiya, test chalaya ya bug reproduce kiya ho toh wahi specific kaam bolo.
