import io
import sys
import tempfile
import unittest
import uuid
from pathlib import Path
sys.path.insert(0,"python")
import research as q
from server import Server


class Socket:
    def __init__(self,raw):
        self.raw=raw
        self.response=b""

    def makefile(self,*args):
        return io.BytesIO(self.raw)

    def sendall(self,data):
        self.response+=data


def request(path,method="GET",data=b"",key="",origin="http://localhost:8787"):
    raw=(f"{method} {path} HTTP/1.0\r\nHost: localhost:8787\r\nOrigin: {origin}\r\n"
         f"Content-Type: application/json\r\nContent-Length: {len(data)}\r\n"
         f"Idempotency-Key: {key}\r\n\r\n").encode()+data
    sock=Socket(raw)
    Server(sock,("127.0.0.1",0),None)
    headers,body=sock.response.split(b"\r\n\r\n",1)
    return int(headers.split()[1]),body


class API(unittest.TestCase):
    def test_cycle(self):
        with tempfile.TemporaryDirectory() as temp:
            self.addCleanup(setattr,q,"RUNS",q.RUNS)
            q.RUNS=Path(temp)
            key=str(uuid.uuid4())
            url="/v1/runs"
            self.assertEqual(request(url,"POST",b"{}",key,"https://invalid.test")[0],403)
            self.assertEqual(request(url,"POST",b'{"shell":true}',key)[0],422)
            for _ in range(2):
                self.assertEqual(request(url,"POST",b"{}",key)[0],201)
            self.assertEqual(request(url,"POST",b'{"lots":5}',key)[0],409)
            self.assertEqual(len(q.json.loads(request(url)[1])),1)
            result=q.json.loads(request(url+"/"+key)[1])
            golden=q.json.loads(Path("fixtures/golden/sma.json").read_bytes())
            self.assertEqual(result["canonical"],golden["canonical"])
            self.assertEqual(result["events"][-1]["nav_atoms"],golden["ending_nav"])
            for field in ("fills","fees"):
                self.assertEqual(result["metrics"][field],golden[field])
            archive=request(url+"/"+key+"/export.zip")[1]
            with q.zipfile.ZipFile(io.BytesIO(archive)) as z:
                for name,digest in result["artifacts"].items():
                    self.assertEqual(q.sha(z.read(name)),digest)
            self.assertEqual(len(q.json.loads(request("/v1/bars")[1])),744)
