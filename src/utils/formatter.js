module.exports = {
    formatDb(value, typeOfData) {
        if (typeOfData === "DateTime") {
            if (!value) return null;

            if (
                typeof value === "string" &&
                value.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
            ) {
                return value;
            }

            const d = value instanceof Date ? value : new Date(value);
            if (!isNaN(d.getTime())) {
                const pad = (n) => String(n).padStart(2, "0");

                return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
            }

            console.error("FORMAT_DB: Valore datetime non valido:", value);
            return null;
        }
        if (typeOfData === "Time") {
            if (!value) return null;

            if (
                typeof value === "string" &&
                value.match(/^\d{2}:\d{2}:\d{2}$/)
            ) {
                return value;
            }

            const d = new Date(value);
            if (!isNaN(d.getTime())) {
                const pad = (num) => String(num).padStart(2, "0");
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