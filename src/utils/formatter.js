module.exports = {
    formatDb(value, typeOfData) {
        if (typeOfData === "DateTime") {
            if (!value) return null;

            // 1. Se è già una stringa nel formato YYYY-MM-DD HH:mm:ss (o simile), passala direttamente
            // Questo evita problemi di fuso orario dovuti al parsing di new Date()
            if (
                typeof value === "string" &&
                value.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
            ) {
                return value;
            }

            // 2. Altrimenti (se è un oggetto Date o una stringa ISO), formattala usando i metodi Locali
            const d = value instanceof Date ? value : new Date(value);
            if (!isNaN(d.getTime())) {
                const pad = (n) => String(n).padStart(2, "0");

                // Usiamo i metodi locali (getFullYear, getHours, etc.) per preservare
                // ciò che l'utente vede nel browser
                return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
            }

            console.error("FORMAT_DB: Valore datetime non valido:", value);
            return null;
        }
        if (typeOfData === "Time") {
            if (!value) return null;

            // 1. Se è una stringa nel formato CORRETTO (HH:mm:ss), la usiamo (caso find/read)
            if (
                typeof value === "string" &&
                value.match(/^\d{2}:\d{2}:\d{2}$/)
            ) {
                return value;
            }

            // 2. In tutti gli altri casi (oggetti Date o stringhe ISO dal frontend),
            // forziamo il parsing e prendiamo SOLO la parte dell'orario
            const d = new Date(value);
            if (!isNaN(d.getTime())) {
                const pad = (num) => String(num).padStart(2, "0");
                // Estrae l'ora locale (getHours) per evitare offset UTC indesiderati
                return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
            }

            return null;
        }
        if (typeOfData === "Date") {
            if (!value) return null;

            if (
                typeof value === "string" &&
                /^\d{4}-\d{2}-\d{2}$/.test(value)
            ) {
                return value;
            }

            const d = new Date(value);
            if (!isNaN(d.getTime())) {
                const year = d.getFullYear();
                const month = String(d.getMonth() + 1).padStart(2, "0");
                const day = String(d.getDate()).padStart(2, "0");

                return `${year}-${month}-${day}`;
            }
            return null;
        }
        if (typeOfData === "Json") {
            if (!value) return null;
            return typeof value === "string" ? value : JSON.stringify(value);
        }
    },
};