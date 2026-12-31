"""Test brechasar's branding and data with the shared MCP implementation."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

INFRA = Path(__file__).resolve().parents[1]
SOURCE = INFRA.parent / "prod" / "mcp" / "mcp_server.py"
REGISTER = INFRA / "mcp" / "register.json"


def setUpModule():
    global server, temporary
    temporary = tempfile.TemporaryDirectory(prefix="brechasar-mcp-test-")
    bundle = Path(temporary.name)
    # Test the two public-label substitutions used for this site.
    branded = SOURCE.read_text(encoding="utf-8").replace("filtraciones-ar", "brechasar")
    branded = branded.replace("filtraciones.ar", "brechasar.com")
    (bundle / "mcp_server.py").write_text(branded, encoding="utf-8")
    shutil.copy(REGISTER, bundle / "register.json")
    spec = importlib.util.spec_from_file_location("brechasar_mcp_server", bundle / "mcp_server.py")
    assert spec and spec.loader
    server = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = server
    spec.loader.exec_module(server)


def tearDownModule():
    temporary.cleanup()
    sys.modules.pop("brechasar_mcp_server", None)


def post(message, headers=None):
    response = server.handler(
        {
            "requestContext": {"http": {"method": "POST"}},
            "headers": {"content-type": "application/json", **(headers or {})},
            "body": json.dumps(message),
            "isBase64Encoded": False,
        },
        None,
    )
    return response, json.loads(response["body"])


def call_tool(name, arguments=None):
    return post(
        {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {"name": name, "arguments": arguments or {}},
        }
    )


class BrechasarMcpTests(unittest.TestCase):
    def test_initialize_and_tool_descriptions_use_brechasar(self):
        response, data = post(
            {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2025-06-18",
                    "capabilities": {},
                    "clientInfo": {"name": "test"},
                },
            }
        )
        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(data["result"]["serverInfo"]["name"], "brechasar")
        self.assertEqual(data["result"]["serverInfo"]["title"], "brechasar.com")
        _, listed = post({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
        self.assertEqual(
            [tool["name"] for tool in listed["result"]["tools"]],
            [
                "search_incidents",
                "get_incident",
                "register_stats",
                "list_disruptions",
            ],
        )
        descriptions = " ".join(tool["description"] for tool in listed["result"]["tools"])
        self.assertIn("brechasar.com", descriptions)
        self.assertNotIn("filtraciones.ar", descriptions)

    def test_search_and_detail_link_to_brechasar_and_keep_verification(self):
        response, data = call_tool(
            "search_incidents",
            {
                "organization": "hospital espanol",
                "dateFrom": "2026-12-21",
                "dateTo": "2026-12-21",
            },
        )
        self.assertEqual(response["statusCode"], 200)
        found = data["result"]["structuredContent"]
        self.assertGreaterEqual(found["total"], 1)
        # Bounded by the date of the case, so a register that grows past
        # DEFAULT_RESULTS cannot push it off this page; and the miss, if there
        # is one, is reported as a miss rather than as a StopIteration.
        case = next(
            (
                item
                for item in found["incidents"]
                if item["id"] == "hospital-espanol-de-mendoza-2026-12-21"
            ),
            None,
        )
        self.assertIsNotNone(case, [item["id"] for item in found["incidents"]])
        self.assertEqual(
            case["url"],
            "https://brechasar.com/brecha/hospital-espanol-de-mendoza-2026-12-21/",
        )
        self.assertEqual(case["verification"], "denied")
        self.assertEqual(case["verificationNotice"]["statement"], "La organización desmintió este caso.")
        _, detail = call_tool("get_incident", {"id": case["id"]})
        self.assertEqual(detail["result"]["structuredContent"]["url"], case["url"])
        self.assertGreater(len(detail["result"]["structuredContent"]["sources"]), 0)

    def test_stats_and_search_cover_the_whole_register(self):
        # The total is read from the register the bundle carries, not written
        # down: the register comes from the panel and grows with each batch.
        total = len(server.INCIDENTS)
        self.assertGreater(total, 10)
        _, result = call_tool("search_incidents", {"limit": 10})
        self.assertEqual(result["result"]["structuredContent"]["total"], total)
        self.assertEqual(len(result["result"]["structuredContent"]["incidents"]), 10)
        _, stats = call_tool("register_stats")
        aggregates = stats["result"]["structuredContent"]
        self.assertEqual(aggregates["incidentCount"], total)
        self.assertEqual(sum(row["count"] for row in aggregates["byVerification"]), total)
        self.assertEqual(sum(row["total"] for row in aggregates["byYear"]), total)

    def test_interruptions_link_to_brechasar_and_stay_out_of_the_counts(self):
        _, listed = call_tool("list_disruptions")
        served = listed["result"]["structuredContent"]
        self.assertEqual(served["total"], len(server.DISRUPTIONS))
        self.assertGreaterEqual(served["total"], 1)
        breaches = {incident["id"] for incident in server.INCIDENTS}
        for interruption in served["disruptions"]:
            self.assertEqual(interruption["kind"], "disruption")
            self.assertTrue(
                interruption["url"].startswith("https://brechasar.com/interrupcion/"),
                interruption["url"],
            )
            self.assertNotIn(interruption["id"], breaches)
            # No risk and no exposed data: a client reading this cannot publish
            # a level nobody estimated.
            self.assertNotIn("risk", interruption)
            self.assertNotIn("dataCategories", interruption)
            # The id resolves in get_incident too, and comes back as what it is.
            _, detail = call_tool("get_incident", {"id": interruption["id"]})
            found = detail["result"]["structuredContent"]
            self.assertEqual(found["kind"], "disruption")
            self.assertEqual(found["url"], interruption["url"])
        _, stats = call_tool("register_stats")
        aggregates = stats["result"]["structuredContent"]
        self.assertEqual(aggregates["incidentCount"], len(server.INCIDENTS))
        self.assertEqual(aggregates["disruptionCount"], served["total"])

    def test_html_get_redirects_to_the_local_connection_guide(self):
        response = server.handler(
            {
                "requestContext": {"http": {"method": "GET"}},
                "headers": {"accept": "text/html"},
                "body": "",
            },
            None,
        )
        self.assertEqual(response["statusCode"], 303)
        self.assertEqual(response["headers"]["Location"], "/conectar/")

    def test_current_protocol_uses_brechasar_identity(self):
        headers = {
            "mcp-protocol-version": server.CURRENT,
            "mcp-method": "server/discover",
        }
        _, data = post(
            {
                "jsonrpc": "2.0",
                "id": 2,
                "method": "server/discover",
                "params": {
                    "_meta": {
                        "io.modelcontextprotocol/protocolVersion": server.CURRENT,
                        "io.modelcontextprotocol/clientCapabilities": {},
                    }
                },
            },
            headers,
        )
        info = data["result"]["_meta"]["io.modelcontextprotocol/serverInfo"]
        self.assertEqual(info["name"], "brechasar")


if __name__ == "__main__":
    unittest.main()
