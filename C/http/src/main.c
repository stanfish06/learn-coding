#include <stdio.h>
#include <stdlib.h>
#include <netdb.h>
#include <string.h>
#include <unistd.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <sys/types.h>

#define DEV 1
#define BMAX 4096
#define PORT 8080
#define SA struct sockaddr

void print_msg(const char* msg, int err) {
  if (err)
    fprintf(stderr, "\033[31m[ERROR]\033[0m %s\n", msg);
  else
    if (DEV)
      printf("\033[32m[INFO]\033[0m %s\n", msg);
}

int main(void) {
  int sockfd, connfd;
  socklen_t len;
  struct sockaddr_in servaddr, cli;

  sockfd = socket(AF_INET, SOCK_STREAM, 0);
  if (sockfd == -1) {
    print_msg("Socket creation failed", 1);
    exit(0);
  }
  else
    print_msg("Socket created", 0);

  bzero(&servaddr, sizeof(servaddr));

  servaddr.sin_family = AF_INET;
  servaddr.sin_addr.s_addr = htonl(INADDR_ANY);
  servaddr.sin_port = htons(PORT);

  int opt = 1;
  if (setsockopt(sockfd, SOL_SOCKET, SO_REUSEADDR, &opt, sizeof(opt)) < 0) {
    print_msg("setsockopt failed", 1);
    close(sockfd);
    exit(EXIT_FAILURE);
  }

  if ((bind(sockfd, (SA*)&servaddr, sizeof(servaddr))) != 0) {
    print_msg("Socket bind failed", 1);
    exit(0);
  }
  else
    print_msg("Socket binded", 0);

  if ((listen(sockfd, 5)) != 0) {
    print_msg("Listen failed", 1);
    exit(0);
  }
  else
    print_msg("Server listening", 0);

  char buff[BMAX];
  const char *response =
    "HTTP/1.1 200 OK\r\n"
    "Content-Type: text/plain\r\n"
    "Content-Length: 6\r\n"
    "Connection: close\r\n"
    "\r\n"
    "Hello!";
  for (;;) {
    len = sizeof(cli);
    connfd = accept(sockfd, (SA*)&cli, &len);
    bzero(buff, BMAX);
    if (connfd < 0) {
      print_msg("Server accept failed", 1);
      continue;
    }
    else {
      print_msg("Server accept client", 0);
      if((read(connfd, buff, sizeof(buff)) < 0)) {
        goto close_conn;
      };
      write(connfd, response, strlen(response));
    }
close_conn:
    close(connfd);
  }

  close(sockfd);
}
