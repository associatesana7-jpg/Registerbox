"""Run with the Department of Posts All India Pincode Directory CSV.
Snapshot https://raw.githubusercontent.com/dropdevrahul/pincodes-india/main/pincode.csv
SHA256 84af12fa29adddedfa9addcf46546000d89d2e2899b2993dc88050fafc8861e2
Attribution and licence are displayed alongside the calculator.
"""
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median

areas = defaultdict(list)
with open(sys.argv[1], encoding='utf-8-sig') as source:
    for office in csv.DictReader(source):
        pin = office['Pincode']
        if office['OfficeName'].upper().startswith(('TEST OFFICE', 'DUMMY OFFICE')):
            continue
        if not re.fullmatch('[1-9][0-9]{5}', pin):
            continue
        try:
            lat, lon = float(office['Latitude']), float(office['Longitude'])
        except ValueError:
            continue
        if 6 <= lat <= 37.6 and 68 <= lon <= 97.6:
            areas[pin].append((lat, lon, office['District'].strip().title(), office['Delivery'] == 'Delivery'))

def centre(points):
    return [round(median(row[n] for row in points), 4) for n in (0, 1)]

# Reject obviously misplaced coordinates relative to the postal subregion.
regions = defaultdict(list)
for pin, offices in areas.items():
    regions[pin[:3]].append(centre(offices))
anchors = {key: centre(group) for key, group in regions.items()}
directory = {}
for pin, offices in sorted(areas.items()):
    lat, lon = anchors[pin[:3]]
    nearby = [row for row in offices if abs(row[0]-lat) < 3 and abs(row[1]-lon) < 3]
    nearby = [row for row in nearby if row[3]] or nearby
    if nearby:
        district = Counter(row[2] for row in nearby).most_common(1)[0][0]
        directory[pin] = [*centre(nearby), district]
if len(directory) < 18000:
    raise ValueError('Check source coverage before publishing')
Path('public/pin-areas.json').write_text(json.dumps(directory, separators=(',', ':')))
print(len(directory), [directory.get(pin) for pin in ('560001','600001','110001','400001','700001','500001')])
