async function seedDataIfNeeded() {
    const count = await DataSheet.countDocuments();
    if (count === 0) {
        try {
            // This safely absolute-paths the file location to the backend root directory
            const jsonPath = path.join(process.cwd(), 'datasheet.json'); 
            const rawData = fs.readFileSync(jsonPath, 'utf8');
            const parsedJson = JSON.parse(rawData);

            const modulesToInsert = Object.keys(parsedJson.modules).map(key => ({
                module_name: key,
                data: parsedJson.modules[key]
            }));

            await DataSheet.insertMany(modulesToInsert);
            console.log("Database seeded with your JSON datasheet successfully!");
        } catch (err) {
            console.error("Failed to automatically seed JSON data:", err);
            throw err; // Forward error to trigger clear terminal logging
        }
    }
}