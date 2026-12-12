"""Make data/us_towns.csv from GeoNames' cities500.zip (places with 500+ people).

Download https://download.geonames.org/export/dump/cities500.zip, then run:

    python scripts/extract_towns.py path/to/cities500.zip data/us_towns.csv

GeoNames data is CC BY 4.0: credit GeoNames wherever the town names are shown.
"""

import csv
import io
import sys
import zipfile

# Real towns and cities. Leaves out sections of cities (PPLX, e.g. "Brooklyn"),
# historical and abandoned places, and the like.
TOWN_CODES = {"PPL", "PPLA", "PPLA2", "PPLA3", "PPLA4", "PPLC"}

# Column positions in the GeoNames file (see its readme.txt)
NAME, LAT, LON, FEATURE_CODE, COUNTRY, ADMIN1, POPULATION = 1, 4, 5, 7, 8, 10, 14


def extract(zip_path: str, out_path: str) -> int:
    with zipfile.ZipFile(zip_path) as zf, open(out_path, "w", newline="", encoding="utf-8") as out:
        writer = csv.writer(out)
        writer.writerow(["name", "state", "population", "lat", "lon"])
        count = 0
        with zf.open("cities500.txt") as raw:
            for line in io.TextIOWrapper(raw, encoding="utf-8"):
                cols = line.rstrip("\n").split("\t")
                if cols[COUNTRY] != "US" or cols[FEATURE_CODE] not in TOWN_CODES:
                    continue
                # For the US, admin1 is the state's two-letter code
                writer.writerow([cols[NAME], cols[ADMIN1], int(cols[POPULATION] or 0), cols[LAT], cols[LON]])
                count += 1
    return count


if __name__ == "__main__":
    print(f"Wrote {extract(sys.argv[1], sys.argv[2])} towns")
