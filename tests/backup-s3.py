"""Run the PostgreSQL exercise against two disposable loopback S3 servers."""
from contextlib import ExitStack
import logging
from multiprocessing import Pipe, Process
import os
import subprocess
import tempfile

import boto3
from moto.server import ThreadedMotoServer


def serve(pipe):
    server = ThreadedMotoServer(ip_address="127.0.0.1", port=0, verbose=False)
    server.start()
    pipe.send("http://127.0.0.1:" + str(server.get_host_and_port()[1]))
    pipe.recv()
    server.stop()


def endpoint(stack):
    parent, child = Pipe()
    worker = Process(target=serve, args=(child,), daemon=True)
    worker.start()
    stack.callback(worker.join, 5)
    stack.callback(parent.send, "stop")
    if not parent.poll(15):
        raise RuntimeError("Local S3 startup failed")
    return parent.recv()


def client(url):
    return boto3.client("s3", endpoint_url=url, region_name="us-east-1",
                        aws_access_key_id="fixture", aws_secret_access_key="fixture")


if __name__ == "__main__":
    logging.getLogger("werkzeug").setLevel(logging.ERROR)
    with ExitStack() as stack:
        source = endpoint(stack)
        destination = endpoint(stack)
        dest = client(destination)
        dest.create_bucket(Bucket="vehilo-drill")
        src = client(source)
        for bucket in ["documents", "receipts", "service-invoices", "vehicle-photos"]:
            src.create_bucket(Bucket=bucket)
        home = stack.enter_context(tempfile.TemporaryDirectory())
        subprocess.run(["tests/backup.sh"], check=True, env={
            "HOME": home, "PATH": os.environ["PATH"],
            "TEST_SOURCE": source, "TEST_DEST": destination,
        })
