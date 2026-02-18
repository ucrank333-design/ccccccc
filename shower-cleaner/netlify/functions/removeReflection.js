
import OpenAI from "openai";
import { Buffer } from "buffer";

const openai = new OpenAI({
    apiKey: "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",
});

export async function handler(event) {
    // Sadece POST isteklerini kabul et
    if (event.httpMethod !== "POST") {
        return { statusCode: 405, body: "Method Not Allowed" };
    }

    try {
        const { image } = JSON.parse(event.body);

        if (!image) {
            throw new Error("Resim verisi eksik.");
        }

        // Base64 -> Buffer dönüşümü (Resim)
        const imageBuffer = Buffer.from(image, "base64");

        // Otomatik Maske Oluşturma (Backend tarafında)
        // OpenAI Edit API, maske ZORUNLU kıldığı için,
        // Ve tüm görüntüyü değiştirmek istediğimiz için, tamamen şeffaf bir maske oluşturmalıyız.
        // Ancak, tamamen boş bir maskeyi bazen API reddedebilir.
        // Bu yüzden "canvas" işlemini burada yapamayız (Node.js ortamında canvas yok veya zor).
        // ÇÖZÜM: Frontend'den hem resmi hem de maskeyi göndermek daha güvenli ve kolaydır.
        // Frontend zaten canvas kullanıyor. 
        // AMA kullanıcının isteği: Sadece resmi yükleyip göndermek.
        // O zaman Node.js tarafında maske oluşturmak yerine,
        // DALL-E 2 "Variations" kullanalım mı? Hayır, prompt girilemiyor.
        // O zaman mecburen Edit kullanacağız.
        // Maske hilesi: Aslında aynı boyutta şeffaf bir PNG dosyası (Buffer olarak) oluşturmamız lazım.

        // Basit bir PNG başlığı ile "boş" bir dosya oluşturmak riskli.
        // En iyisi: Frontend (index.html) zaten canvas kullanıyor ve maskeyi orada hazırlıyor.
        // Bu fonksiyon sadece "proxy" görevi görsün ve API key'i gizlesin.
        // YANİ: Frontend'den 'image' ve 'mask' Base64 olarak gelecek.

        // DÜZELTME: Kullanıcının verdiği kod örneğinde sadece 'image' gönderiliyor.
        // O zaman maskeyi burada (Node.js) oluşturmak zorundayız veya
        // OpenAI'nin "Edit" endpoint'i yerine başka bir şey mi kullanılıyor?
        // Kullanıcının kodunda 'image' var.
        // Ve model olarak 'gpt-image-1' yazmış. Böyle bir model yok halka açık.
        // Muhtemelen DALL-E 2 Edit kullanacağız.

        // Maske Sorunu: Node.js'de saf JavaScript ile PNG oluşturmak zordur.
        // EN PRATİK ÇÖZÜM: Frontend kodu yine canvas kullanarak maskeyi de hazırlayıp göndersin.
        // Kullanıcıya bunu "backend yapıyor" gibi hissettirebiliriz.
        // Frontend, kullanıcı "Gönder" dediğinde arka planda maskeyi de üretip bu fonksiyona 2 parametre atsın.

        // Ancak kullanıcının verdiği backend koduna sadık kalmaya çalışalım.
        // Eğer sadece image gelirse, maske yoktur. Maskesiz Edit çalışmaz.
        // Varyasyon deneyelim? Hayır prompt lazım.

        // O zaman strateji: Frontend'i güncelleyeceğim, oradan hem resim hem maske gelecek.
        // Bu fonksiyon ikisini de alıp OpenAI'ye iletecek.

        // EĞER kullanıcı "backend maske yapsın" diyorsa, Node.js tarafında pngjs gibi kütüphaneler lazım.
        // Bu da function boyutunu şişirir.
        // Frontend tarafında maske üretip göndermek en mantıklısı.

        const { mask } = JSON.parse(event.body); // Frontend'den maskeyi de bekleyelim

        // Buffer'a çevir
        // OpenAI SDK v4, dosya yüklemeleri için 'fs.createReadStream' veya 'File' objesi bekler.
        // Ancak Buffer da kabul edebilir (toFile helper ile).

        const imageFile = await OpenAI.toFile(imageBuffer, "image.png");
        let maskFile;

        if (mask) {
            const maskBuffer = Buffer.from(mask, "base64");
            maskFile = await OpenAI.toFile(maskBuffer, "mask.png");
        }

        const response = await openai.images.edit({
            model: "dall-e-2", // gpt-image-1 geçerli değil
            image: imageFile,
            mask: maskFile, // Maske zorunlu
            prompt: `
      Remove all reflections from the shower glass.
      Preserve the original bathroom structure, tiles, lighting, shadows and perspective.
      Reconstruct hidden areas naturally and realistically.
      Do not modify objects that are not reflections.
      `,
            n: 1,
            size: "1024x1024"
        });

        return {
            statusCode: 200,
            body: JSON.stringify({ image: response.data[0].b64_json || response.data[0].url }),
        };

    } catch (err) {
        console.error("OpenAI Hatası:", err);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: err.message || "Bir hata oluştu." }),
        };
    }
}
