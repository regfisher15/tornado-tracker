from app.history import parse_tornado


def row(**overrides):
    """A typical CSV row, as text. Pass overrides to change fields."""
    base = {
        "yr": "1950", "mo": "01", "dy": "03", "time": "11:00:00", "st": "MO",
        "mag": "3", "fc": "0", "inj": "3", "fat": "0", "len": "9.5", "wid": "150",
        "ns": "1", "slat": "38.77", "slon": "-90.22", "elat": "38.83", "elon": "-90.03",
    }
    return {**base, **overrides}


def test_parse_tornado_maps_core_fields():
    t = parse_tornado(row())
    assert t["occurred_on"].isoformat() == "1950-01-03"
    assert t["year"] == 1950 and t["month"] == 1
    assert t["hour"] == 11
    assert t["state"] == "MO"
    assert t["magnitude"] == 3
    assert t["injuries"] == 3 and t["fatalities"] == 0
    assert t["length_miles"] == 9.5


def test_parse_tornado_builds_a_line_when_end_point_is_known():
    t = parse_tornado(row())
    assert t["has_end_point"] is True
    assert t["track"].data == "LINESTRING(-90.22 38.77, -90.03 38.83)"


def test_parse_tornado_uses_start_point_when_end_is_missing():
    t = parse_tornado(row(elat="0", elon="0"))
    assert t["has_end_point"] is False
    assert t["track"].data == "POINT(-90.22 38.77)"


def test_parse_tornado_treats_identical_start_and_end_as_a_point():
    t = parse_tornado(row(elat="38.77", elon="-90.22"))
    assert t["has_end_point"] is False


def test_parse_tornado_unknown_magnitude_becomes_none():
    assert parse_tornado(row(mag="-9"))["magnitude"] is None


def test_parse_tornado_skips_rows_without_a_start_point():
    assert parse_tornado(row(slat="0", slon="0")) is None


def test_parse_tornado_skips_garbled_rows():
    assert parse_tornado({"yr": "oops"}) is None