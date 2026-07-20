import sys
import json
import requests

def search_foreign_scholarships(country=None, study_level=None, keyword=None):
    api_url = "https://api.scholarshipportal.com/en/api/v1/scholarships"
    
    # Bypasses the 403 Forbidden errors from the notebook
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }
    
    params = {}
    if country: params['country'] = country
    if study_level: params['study_level'] = study_level
    if keyword: params['keyword'] = keyword

    try:
        response = requests.get(api_url, params=params, headers=headers)
        if response.status_code == 200:
            data = response.json().get('data', [])
            scholarships = []
            for item in data:
                scholarships.append({
                    "Title": item['attributes']['title'],
                    "Provider": item['attributes']['provider']['name'],
                    "Country": item['attributes']['country']['name'],
                    "Website": item['attributes']['url']
                })
            return {"success": True, "scholarships": scholarships}
        else:
            return {"success": False, "error": f"Status code {response.status_code}"}
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    country_input = sys.argv[1] if len(sys.argv) > 1 else ""
    level_input = sys.argv[2] if len(sys.argv) > 2 else ""
    keyword_input = sys.argv[3] if len(sys.argv) > 3 else ""

    result = search_foreign_scholarships(country_input, level_input, keyword_input)
    print(json.dumps(result))