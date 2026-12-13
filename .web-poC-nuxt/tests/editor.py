"""Run against a locally built Nuxt instance with Python Playwright and Chromium."""
import json
import os
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def exercise(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(os.getenv("EDITOR_URL", "http://localhost:3333"))
    status = page.locator("aside p")
    press = page.keyboard.press

    def click(label):
        page.get_by_role("button", name=label).click()

    def export():
        with page.expect_download() as download:
            click("导出编辑数据")
        data = json.loads(download.value.path().read_text())
        assert data["assistantStaff"] == "Annotation"
        print(json.dumps(data, ensure_ascii=False))
        return ET.fromstring(data["musicXml"]).findall("part")[-1]

    click("加载乐谱")
    expect(status).to_have_text("MusicXML 已显示", timeout=15000)
    expect(page.locator(".score-svg svg").first).to_be_visible()
    click("添加标注")
    expect(status).to_contain_text("已在乐谱下方添加")
    for key in ["c", "d"]:
        press(key)
        expect(status).to_contain_text("写入 " + key.upper())
    staff = page.locator("g.measure").first.locator("g.staff").last
    staff.locator("g.notehead").first.click(force=True)
    expect(page.locator(".selection-highlight")).to_be_visible()
    press("Control+l")
    field = page.locator("#score-area input")
    field.fill("64")
    press("Space")
    expect(status).to_contain_text("请输入下一个")
    press("Escape")
    assert export().findtext(".//lyric/text") == "64"
    press("Delete")
    expect(status).to_contain_text("已移除")
    assert len(export().findall(".//pitch")) == 1
    press("Escape")
    page.locator("input[type=file]").set_input_files(Path(__file__).parents[1] / "public/sample.musicxml")
    expect(status).to_contain_text("已显示：sample.musicxml")
    click("添加标注")
    expect(status).to_contain_text("已在乐谱下方添加")
    staff.locator("g.clef").first.click(force=True)
    expect(status).to_contain_text("已选中谱号")
    press("g")
    expect(status).to_contain_text("高音谱号")
    press("Escape")
    for key in ["e", "f"]:
        press(key)
        expect(status).to_contain_text("写入 " + key.upper())
    heads = staff.locator("g.notehead")
    heads.first.click(force=True)
    heads.nth(1).click(force=True, modifiers=["Control"])
    expect(status).to_contain_text("已全选")
    press("Delete")
    expect(status).to_contain_text("已删除全选区域内的 2")
    assert not export().findall(".//pitch")
    press("c")
    expect(status).to_contain_text("写入 C4")
    press("+")
    expect(status).to_contain_text("连线待用于")
    press("c")
    expect(status).to_contain_text("写入 C4")
    assert [tie.get("type") for tie in export().findall(".//tie")] == ["start", "stop"]
    press("Control+ArrowRight")
    expect(status).to_contain_text("写入 C#4")
    assert export().findtext(".//accidental") == "sharp"
    press(".")
    expect(status).to_contain_text("（附点）")
    assert export().find(".//dot") is not None
    assert not errors, errors


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page()
    page.set_default_timeout(4000)
    exercise(page)
    browser.close()
